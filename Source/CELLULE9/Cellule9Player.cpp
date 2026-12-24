#include "Cellule9Game.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/InputComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Engine/World.h"
#include "InputCoreTypes.h"

ACellule9Pawn::ACellule9Pawn()
{
    PrimaryActorTick.bCanEverTick=true;
    GetCapsuleComponent()->InitCapsuleSize(34,88);
    bUseControllerRotationYaw=true;
    GetCharacterMovement()->bOrientRotationToMovement=false;
    GetCharacterMovement()->MaxWalkSpeed=235;
    GetCharacterMovement()->MaxAcceleration=850;
    GetCharacterMovement()->BrakingDecelerationWalking=900;
    Camera=CreateDefaultSubobject<UCameraComponent>(TEXT("Eyes"));
    Camera->SetupAttachment(GetCapsuleComponent());
    Camera->SetRelativeLocation(FVector(0,0,64));
    Camera->bUsePawnControlRotation=true;
    Camera->SetFieldOfView(78);
}
void ACellule9Pawn::BeginPlay()
{
    Super::BeginPlay();
#if PLATFORM_ANDROID || PLATFORM_IOS
    bTouchUI=true;
#else
    bTouchUI=false;
#endif
    if (auto* PC=Cast<APlayerController>(GetController())) PC->bEnableTouchEvents=true;
}
void ACellule9Pawn::SetupPlayerInputComponent(UInputComponent* Input)
{
    Super::SetupPlayerInputComponent(Input);
    Input->BindAxis(TEXT("C9Forward"),this,&ACellule9Pawn::Forward);
    Input->BindAxis(TEXT("C9Right"),this,&ACellule9Pawn::Right);
    Input->BindAxis(TEXT("C9Yaw"),this,&ACellule9Pawn::Yaw);
    Input->BindAxis(TEXT("C9Pitch"),this,&ACellule9Pawn::Pitch);
    Input->BindKey(EKeys::E,IE_Pressed,this,&ACellule9Pawn::Use);
    Input->BindKey(EKeys::Gamepad_FaceButton_Bottom,IE_Pressed,this,&ACellule9Pawn::Use);
}
void ACellule9Pawn::Forward(float V)
{
    if (Controller) AddMovementInput(GetActorForwardVector(),V);
}
void ACellule9Pawn::Right(float V)
{
    if (Controller) AddMovementInput(GetActorRightVector(),V);
}
void ACellule9Pawn::Yaw(float V) { AddControllerYawInput(V); }
void ACellule9Pawn::Pitch(float V) { AddControllerPitchInput(V); }
void ACellule9Pawn::Use()
{
    AActor* A=UGameplayStatics::GetActorOfClass(this,ACellule9World::StaticClass());
    auto* W=Cast<ACellule9World>(A);
    if (W && W->Completed())
    {
        UGameplayStatics::OpenLevel(this,FName(*UGameplayStatics::GetCurrentLevelName(this,true)));
        return;
    }
    if (Focus.IsValid()) { Focus->Interact(); return; }
    if (HouseFocus.IsValid() && HouseFocus->ActorHasTag(TEXT("HouseDoor")))
    {
        FRotator DoorRotation=HouseFocus->GetActorRotation();
        if (HouseFocus->ActorHasTag(TEXT("HouseDoorOpen")))
        {
            DoorRotation.Yaw-=88.f;
            HouseFocus->Tags.Remove(TEXT("HouseDoorOpen"));
        }
        else
        {
            DoorRotation.Yaw+=88.f;
            HouseFocus->Tags.AddUnique(TEXT("HouseDoorOpen"));
        }
        HouseFocus->SetActorRotation(DoorRotation);
    }
}
FString ACellule9Pawn::FocusPrompt() const
{
    if (Focus.IsValid()) return Focus->Prompt();
    if (HouseFocus.IsValid() && HouseFocus->ActorHasTag(TEXT("HouseDoor")))
        return HouseFocus->ActorHasTag(TEXT("HouseDoorOpen")) ? TEXT("[ E ]  FERMER LA PORTE") : TEXT("[ E ]  OUVRIR LA PORTE");
    return FString();
}
void ACellule9Pawn::Tick(float Dt)
{
    Super::Tick(Dt);
    if (!IsLocallyControlled()) return;
    if (bTouchUI) TouchTick(Dt);
    TraceClock+=Dt;
    if (TraceClock<.1f) return;
    TraceClock=0;
    FHitResult Hit;
    const FVector Start=Camera->GetComponentLocation();
    FCollisionQueryParams Params(SCENE_QUERY_STAT(C9Interact),false,this);
    if (GetWorld()->LineTraceSingleByChannel(Hit,Start,Start+Camera->GetForwardVector()*300,
        ECC_Visibility,Params))
    {
        Focus=Cast<ACellule9Terminal>(Hit.GetActor());
        HouseFocus=(!Focus.IsValid() && Hit.GetActor()->ActorHasTag(TEXT("HouseDoor"))) ? Hit.GetActor() : nullptr;
    }
    else { Focus.Reset(); HouseFocus.Reset(); }
}
void ACellule9Pawn::TouchTick(float Dt)
{
    auto* PC=Cast<APlayerController>(GetController());
    if (!PC) return;
    PC->bEnableTouchEvents=true;
    int32 W=0,H=0; PC->GetViewportSize(W,H);
    if (W<=0 || H<=0) return;
    const float Scale=FMath::Max(1.f,H/720.f);
    bool MoveDown=false, LookDown=false, UseDown=false;
    for (int32 I=0; I<5; ++I)
    {
        float X=0,Y=0; bool Down=false;
        PC->GetInputTouchState((ETouchIndex::Type)I,X,Y,Down);
        if (!Down) continue;
        FVector2D P(X,Y);
        if (X>W*.76f && Y>H*.68f) { UseDown=true; continue; }
        if (I==MoveFinger)
        {
            MoveDown=true; MoveTouchPosition=P; continue;
        }
        if (I==LookFinger)
        {
            LookDown=true;
            FVector2D Delta=(P-LookLast)/Scale;
            AddControllerYawInput(Delta.X*.12f);
            AddControllerPitchInput(-Delta.Y*.12f);
            LookLast=P; continue;
        }
        if (X<W*.45f && MoveFinger<0)
        {
            MoveFinger=I; MoveDown=true; bMoveTouch=true;
            MoveTouchOrigin=P; MoveTouchPosition=P;
        }
        else if (LookFinger<0)
        {
            LookFinger=I; LookDown=true; LookLast=P;
        }
    }
    if (!MoveDown) { MoveFinger=-1; bMoveTouch=false; }
    if (!LookDown) LookFinger=-1;
    if (bMoveTouch)
    {
        FVector2D D=(MoveTouchPosition-MoveTouchOrigin)/(70.f*Scale);
        D= D.GetClampedToMaxSize(1.f);
        Forward(-D.Y); Right(D.X);
    }
    if (UseDown && !bUseHeld) Use();
    bUseHeld=UseDown;
}

ACellule9GameMode::ACellule9GameMode()
{
    DefaultPawnClass=ACellule9Pawn::StaticClass();
    HUDClass=ACellule9HUD::StaticClass();
}
void ACellule9GameMode::StartPlay()
{
    const FString LevelName=UGameplayStatics::GetCurrentLevelName(this,true);
    // Keep the original CELLULE9 train prototype isolated from the new THE HOUSE level.
    if (LevelName.Contains(TEXT("Entry")) &&
        !UGameplayStatics::GetActorOfClass(this,ACellule9World::StaticClass()))
        GetWorld()->SpawnActor<ACellule9World>(FVector::ZeroVector,FRotator::ZeroRotator);
    Super::StartPlay();
}
void ACellule9GameMode::RestartPlayer(AController* NewPlayer)
{
    if (!NewPlayer) return;
    if (AActor* StartSpot=FindPlayerStart(NewPlayer))
        RestartPlayerAtPlayerStart(NewPlayer,StartSpot);
    else
        RestartPlayerAtTransform(NewPlayer,FTransform(FRotator::ZeroRotator,FVector(120,0,100)));
}
